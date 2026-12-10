import "server-only";
import { createHash, createHmac } from "node:crypto";
import { getOrderLinkSecret } from "@/lib/supabase/env";

/** 32 bytes of HMAC in base64url: 43 characters, 256 bits. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * The private order link's token. Derived from the idempotency key, so a
 * retry and a later email rebuild the same link without storing it.
 */
export function orderToken(
  idempotencyKey: string,
  secret = getOrderLinkSecret(),
) {
  return createHmac("sha256", secret)
    .update(`order-link:${idempotencyKey}`)
    .digest("base64url");
}

/** What the database stores and looks orders up by. */
export function hashOrderToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const isOrderToken = (value: string) => TOKEN.test(value);

/** A rate-limit key that never stores the address itself. */
export function hashedClientKey(
  scope: string,
  address: string,
  secret = getOrderLinkSecret(),
) {
  const digest = createHmac("sha256", secret)
    .update(`client:${address}`)
    .digest("hex");
  return `${scope}:${digest}`;
}
