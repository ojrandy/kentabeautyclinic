import { z } from "zod";

export type EmailConfig =
  | { ready: false; reason: "no_api_key" | "no_test_address" }
  | {
      ready: true;
      apiKey: string;
      from: string;
      /** Outside production every email goes here instead. */
      testAddress: string | null;
    };

const address = z.email();

/**
 * Production (`APP_ENV=production`, set by hand on hosts such as Hostinger,
 * or Vercel's `VERCEL_ENV`) sends to real recipients. Everything else,
 * including `next start` on a laptop and preview deployments, sends only to
 * EMAIL_TEST_TO, and sends nothing without it.
 */
export function emailConfig(
  env: Record<string, string | undefined> = process.env,
): EmailConfig {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ready: false, reason: "no_api_key" };

  const live = env.APP_ENV === "production" || env.VERCEL_ENV === "production";
  const test = env.EMAIL_TEST_TO?.trim() ?? "";
  if (!live && !address.safeParse(test).success) {
    return { ready: false, reason: "no_test_address" };
  }
  return {
    ready: true,
    apiKey,
    from:
      env.EMAIL_FROM?.trim() ||
      "Kenta Beauty Clinic <orders@kentabeautyclinic.com>",
    testAddress: live ? null : test,
  };
}
