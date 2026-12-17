import "server-only";
import { Resend } from "resend";
import type { DeliveryDeps } from "./deliver";

// Resend refused the message itself; sending it again changes nothing.
// `invalid_idempotent_request` means an earlier attempt used this row's key
// with other content. Retrying cannot tell whether that one went out, so the
// row is marked not sent and staff can send a fresh copy.
const PERMANENT = new Set([
  "validation_error",
  "missing_required_field",
  "invalid_parameter",
  "invalid_attachment",
  "invalid_idempotency_key",
  "invalid_idempotent_request",
]);

export function resendSender(apiKey: string): DeliveryDeps["send"] {
  const resend = new Resend(apiKey);
  return async (message, idempotencyKey) => {
    try {
      const { error } = await resend.emails.send(message, { idempotencyKey });
      if (!error) return { ok: true };
      return {
        ok: false,
        error: `resend:${error.name}`,
        permanent: PERMANENT.has(error.name),
      };
    } catch {
      return { ok: false, error: "network", permanent: false };
    }
  };
}
