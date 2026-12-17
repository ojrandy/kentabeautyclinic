import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils/format";
import type { DeskEmail, EmailStatus } from "../types";
import { ResendEmail } from "./resend-email";

const TONE: Record<EmailStatus, "neutral" | "warning" | "success" | "danger"> =
  {
    queued: "warning",
    sending: "warning",
    sent: "success",
    failed: "danger",
  };

/**
 * Every email this order queued, newest first, with whether it went out.
 * Staff can send a fresh copy of any email that is not already waiting.
 */
export function OrderEmails({
  emails,
  hasCustomerEmail,
  ready,
}: {
  emails: DeskEmail[];
  hasCustomerEmail: boolean;
  ready: boolean;
}) {
  const t = useTranslations("admin.orders.emails");
  const locale = useLocale();

  return (
    <section
      aria-labelledby="emails-title"
      className="grid gap-3"
      data-order-emails
    >
      <h2
        id="emails-title"
        className="font-display text-lg font-semibold text-forest"
      >
        {t("title")}
      </h2>
      {!ready && (
        <p className="rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
          {t("notConfigured")}
        </p>
      )}
      {!hasCustomerEmail && (
        <p className="text-sm text-muted">{t("noCustomerEmail")}</p>
      )}
      {emails.length === 0 ? (
        <p className="text-muted">{t("none")}</p>
      ) : (
        <ul className="grid divide-y divide-line">
          {emails.map((email) => (
            <li
              key={email.id}
              className="grid gap-1.5 py-3 first:pt-0 last:pb-0"
              data-email={email.template}
              data-email-status={email.status}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {t(`templates.${email.template}`)}
                </p>
                <Badge tone={TONE[email.status]}>
                  {t(`statuses.${email.status}`)}
                </Badge>
              </div>
              <p className="text-sm break-all text-muted">
                {email.recipient
                  ? t("to", { recipient: email.recipient })
                  : t("toClinic")}
              </p>
              {email.status === "sent" && email.sentAt && (
                <p className="text-sm text-muted">
                  {t("sentAt", { date: formatDateTime(email.sentAt, locale) })}
                </p>
              )}
              {email.status === "queued" && email.attempts > 0 && (
                <p className="text-sm text-muted">
                  {t("retry", { attempts: email.attempts })}
                </p>
              )}
              {email.status === "failed" && (
                <p className="text-sm text-muted">
                  {t("gaveUp", { attempts: email.attempts })}
                </p>
              )}
              {email.problem && email.status !== "sent" && (
                <p className="text-sm text-danger">
                  {t(`problems.${email.problem}`)}
                </p>
              )}
              {(email.status === "sent" || email.status === "failed") && (
                <ResendEmail emailId={email.id} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
