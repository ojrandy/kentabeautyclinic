import "server-only";
import { headers } from "next/headers";

/** The visitor's address, for rate limits only. Store an HMAC of it, never the address. */
export async function clientAddress() {
  const list = await headers();
  // Vercel sets the first entry to the visitor's address.
  return (
    list.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    list.get("x-real-ip") ||
    "unknown"
  );
}
