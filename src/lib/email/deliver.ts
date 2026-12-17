import { renderEmail } from "@/emails/render";
import { emailTranslator } from "@/emails/translator";
import type { EmailContent, EmailContext, EmailTemplate } from "@/emails/types";
import type { Locale } from "@/i18n/routing";

/** One claimed outbox row. */
export type OutboxRow = {
  id: string;
  claimId: string;
  template: EmailTemplate;
  orderId: string | null;
  recipient: string | null;
  locale: Locale;
  payload: unknown;
  attempts: number;
};

export type Failure = { ok: false; error: string; permanent: boolean };

/** What to send for a row, read when sending so it is never stale. */
export type Prepared =
  | {
      ok: true;
      /** Null when a clinic email has no order address to go to. */
      to: string | null;
      content: EmailContent;
      context: Omit<EmailContext, "testFor">;
    }
  | Failure;

export type Message = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type DeliveryDeps = {
  claim: (limit: number) => Promise<OutboxRow[]>;
  /** False when a later run took the row over; that run records the result. */
  finish: (row: OutboxRow, failure: Failure | null) => Promise<boolean>;
  prepare: (row: OutboxRow) => Promise<Prepared>;
  /** `idempotencyKey` is the same on every attempt at one row. */
  send: (
    message: Message,
    idempotencyKey: string,
  ) => Promise<{ ok: true } | Failure>;
  from: string;
  /** Outside production, the only address anything is sent to. */
  testAddress: string | null;
};

export type DeliveryReport = { sent: number; retrying: number; failed: number };

/**
 * Sends due emails until none are left, `max` have been tried, or the
 * deadline passes. Every row is finished, even when preparing it throws,
 * so nothing stays claimed longer than its lease.
 */
export async function deliverDue(
  deps: DeliveryDeps,
  { max = 50, batch = 10, deadline = Infinity } = {},
): Promise<DeliveryReport> {
  const report: DeliveryReport = { sent: 0, retrying: 0, failed: 0 };
  let tried = 0;

  while (tried < max && Date.now() < deadline) {
    const rows = await deps.claim(Math.min(batch, max - tried));
    if (rows.length === 0) break;
    for (const row of rows) {
      tried += 1;
      const failure = await deliverOne(deps, row);
      await deps.finish(row, failure);
      if (!failure) report.sent += 1;
      else if (failure.permanent || row.attempts >= MAX_ATTEMPTS)
        report.failed += 1;
      else report.retrying += 1;
    }
  }
  return report;
}

/** Matches the database: seven waits, so eight attempts. */
export const MAX_ATTEMPTS = 8;

async function deliverOne(
  deps: DeliveryDeps,
  row: OutboxRow,
): Promise<Failure | null> {
  try {
    const prepared = await deps.prepare(row);
    if (!prepared.ok) return prepared;

    let to = prepared.to;
    let testFor: string | null = null;
    if (deps.testAddress) {
      testFor = to ?? emailTranslator(row.locale)("clinicAddress");
      to = deps.testAddress;
    }
    if (!to) return { ok: false, error: "no_clinic_address", permanent: false };

    const email = await renderEmail(prepared.content, {
      ...prepared.context,
      testFor,
    });
    const result = await deps.send(
      { from: deps.from, to, ...email },
      `outbox-${row.id}`,
    );
    return result.ok ? null : result;
  } catch {
    // Never record the message: it may hold customer details.
    return { ok: false, error: "unexpected", permanent: false };
  }
}
