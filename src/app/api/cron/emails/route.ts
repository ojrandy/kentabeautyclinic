import { timingSafeEqual } from "node:crypto";
import { sendDueEmails } from "@/lib/email/send";

// Up to 50 emails a run; Resend answers in well under a second each.
export const maxDuration = 60;

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET;
  // Without a secret the route is closed, never open.
  if (!secret || secret.length < 32) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Sends due emails and retries failed ones. Called every five minutes. */
export async function POST(request: Request) {
  if (!authorised(request)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const result = await sendDueEmails();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}

// Vercel Cron calls with GET and the same Authorization header.
export const GET = POST;
