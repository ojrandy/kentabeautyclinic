import { afterEach, describe, expect, test, vi } from "vitest";
import { getPublicEnv, getSecretEnv } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("Supabase environment", () => {
  test("returns valid values", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    expect(getPublicEnv().NEXT_PUBLIC_SUPABASE_URL).toBe(
      "https://example.supabase.co",
    );
  });

  test("names every missing variable", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined);
    expect(getPublicEnv).toThrow(/SUPABASE_URL is missing/);
    expect(getPublicEnv).toThrow(/PUBLISHABLE_KEY is missing/);
  });

  test("catches swapped keys without printing them", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_publishable_wrong");
    expect(getSecretEnv).toThrow(/SUPABASE_SECRET_KEY should start with/);
    expect(getSecretEnv).not.toThrow(/wrong/);
  });
});
