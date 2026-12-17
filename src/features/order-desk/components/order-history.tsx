import { useLocale, useTranslations } from "next-intl";
import { formatXaf } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils/format";
import type { DeskEvent } from "../types";
import { NoteForm } from "./note-form";

// The customer creates the order and sends proofs; everything else is staff.
const CUSTOMER_EVENTS = new Set(["created", "proof_submitted"]);

export function OrderHistory({
  orderId,
  events,
}: {
  orderId: string;
  events: DeskEvent[];
}) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();

  function title(event: DeskEvent) {
    switch (event.type) {
      case "quote_set": {
        const fee = Number(event.note);
        return t("history.events.quote_set", {
          fee: Number.isSafeInteger(fee) ? formatXaf(fee, locale) : "",
        });
      }
      case "status_changed":
        return t("history.events.status_changed", {
          status: event.toStatus ? t(`statuses.${event.toStatus}`) : "",
        });
      default:
        return t(`history.events.${event.type}`);
    }
  }

  // The fee is in the title already; other notes are shown as written.
  const body = (event: DeskEvent) =>
    event.type === "quote_set" ? null : event.note;

  return (
    <section aria-labelledby="history-title" className="grid gap-4">
      <h2
        id="history-title"
        className="font-display text-xl font-semibold text-forest"
      >
        {t("history.title")}
      </h2>
      <ol className="grid gap-0" data-history>
        {events.map((event) => (
          <li
            key={event.id}
            className="relative grid gap-1 border-l-2 border-line pb-5 pl-5 last:pb-0"
          >
            <span
              aria-hidden
              className="absolute top-1.5 -left-[7px] size-3 rounded-full bg-leaf ring-4 ring-paper"
            />
            <p className="font-semibold">{title(event)}</p>
            {body(event) && (
              <p className="rounded-control bg-mint px-3 py-2 whitespace-pre-line">
                {body(event)}
              </p>
            )}
            <p className="text-sm text-muted">
              {formatDateTime(event.createdAt, locale)}
              {event.actor
                ? ` · ${t("history.by", { name: event.actor })}`
                : CUSTOMER_EVENTS.has(event.type)
                  ? ` · ${t("history.byCustomer")}`
                  : ""}
            </p>
          </li>
        ))}
      </ol>
      <NoteForm orderId={orderId} />
    </section>
  );
}
