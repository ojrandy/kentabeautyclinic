import { describe, expect, it } from "vitest";
import { emailConfig } from "./config";

describe("emailConfig", () => {
  it("sends nothing without a Resend key", () => {
    expect(emailConfig({ EMAIL_TEST_TO: "dev@example.com" })).toEqual({
      ready: false,
      reason: "no_api_key",
    });
  });

  it("outside production, sends only to a valid test address", () => {
    expect(emailConfig({ RESEND_API_KEY: "re_test" })).toEqual({
      ready: false,
      reason: "no_test_address",
    });
    expect(
      emailConfig({
        RESEND_API_KEY: "re_test",
        VERCEL_ENV: "preview",
        EMAIL_TEST_TO: "not an address",
      }),
    ).toMatchObject({ ready: false });
    expect(
      emailConfig({
        RESEND_API_KEY: "re_test",
        VERCEL_ENV: "preview",
        EMAIL_TEST_TO: "dev@example.com",
      }),
    ).toMatchObject({ ready: true, testAddress: "dev@example.com" });
  });

  it("sends to real recipients in production only", () => {
    expect(
      emailConfig({
        RESEND_API_KEY: "re_live",
        VERCEL_ENV: "production",
        EMAIL_TEST_TO: "dev@example.com",
        EMAIL_FROM: "Kenta <orders@example.com>",
      }),
    ).toEqual({
      ready: true,
      apiKey: "re_live",
      from: "Kenta <orders@example.com>",
      testAddress: null,
    });
  });

  it("treats APP_ENV=production as live off Vercel", () => {
    expect(
      emailConfig({ RESEND_API_KEY: "re_live", APP_ENV: "production" }),
    ).toMatchObject({ ready: true, testAddress: null });
  });
});
