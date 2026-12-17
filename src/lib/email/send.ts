import "server-only";
import { after } from "next/server";
import { emailConfig } from "./config";
import { deliverDue, type DeliveryReport } from "./deliver";
import { outboxStore } from "./outbox";
import { resendSender } from "./resend";

export type SendResult =
  | ({ ok: true } & DeliveryReport)
  | { ok: false; skipped: "no_api_key" | "no_test_address" };

/**
 * Sends what is due from the outbox. Without a Resend key, or outside
 * production without a test address, it sends nothing and the emails wait:
 * a missing setting is not a failed attempt.
 */
export async function sendDueEmails(
  options: { max?: number; seconds?: number } = {},
): Promise<SendResult> {
  const config = emailConfig();
  if (!config.ready) return { ok: false, skipped: config.reason };
  const report = await deliverDue(
    {
      ...outboxStore(),
      send: resendSender(config.apiKey),
      from: config.from,
      testAddress: config.testAddress,
    },
    {
      max: options.max ?? 50,
      deadline: Date.now() + (options.seconds ?? 40) * 1000,
    },
  );
  return { ok: true, ...report };
}

/**
 * Tries the emails an action just queued once its response has gone, so the
 * customer never waits on Resend. The scheduled job retries anything left.
 */
export function sendEmailsAfterResponse() {
  after(async () => {
    try {
      await sendDueEmails({ max: 10, seconds: 20 });
    } catch {
      // The scheduled job picks them up.
    }
  });
}
