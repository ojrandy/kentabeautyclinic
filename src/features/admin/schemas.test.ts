import { describe, expect, it } from "vitest";
import {
  emailLinkFrom,
  fieldErrorsOf,
  setPasswordSchema,
  signInSchema,
} from "./schemas";

const errorsOf = (input: unknown) => {
  const result = setPasswordSchema.safeParse(input);
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("signInSchema", () => {
  it("trims and lower-cases the address", () => {
    const parsed = signInSchema.parse({
      email: "  Owner@Example.COM ",
      password: "x",
    });
    expect(parsed.email).toBe("owner@example.com");
  });

  it("names each missing field", () => {
    const result = signInSchema.safeParse({ email: "owner", password: "" });
    expect(result.success).toBe(false);
    expect(fieldErrorsOf(result.error!)).toEqual({
      email: "email",
      password: "passwordRequired",
    });
  });
});

describe("setPasswordSchema", () => {
  const good = "a long enough sentence";

  it("accepts a matching password of at least ten characters", () => {
    expect(errorsOf({ password: good, confirm: good })).toEqual({});
  });

  it("refuses a short password and a mismatch", () => {
    expect(errorsOf({ password: "short", confirm: "short" }).password).toBe(
      "passwordShort",
    );
    expect(errorsOf({ password: good, confirm: `${good}!` }).confirm).toBe(
      "mismatch",
    );
  });

  it("counts bytes, as bcrypt does, not characters", () => {
    const accented = "é".repeat(40); // 80 bytes
    expect(errorsOf({ password: accented, confirm: accented }).password).toBe(
      "passwordLong",
    );
  });

  it("needs a link type with a token", () => {
    const tokenOnly = { password: good, confirm: good, tokenHash: "abcdef123" };
    expect(errorsOf(tokenOnly).tokenHash).toBe("linkExpired");
    expect(errorsOf({ ...tokenOnly, type: "recovery" })).toEqual({});
  });

  it("refuses a token with characters a link never has", () => {
    const odd = { password: good, confirm: good, type: "invite" };
    expect(
      errorsOf({ ...odd, tokenHash: "abc def'--" }).tokenHash,
    ).toBeTruthy();
  });
});

describe("emailLinkFrom", () => {
  const hash = "pkce_0123456789abcdef";

  it("reads our own token-hash links with their type", () => {
    expect(emailLinkFrom({ token_hash: hash, type: "invite" })).toEqual({
      tokenHash: hash,
      type: "invite",
    });
  });

  it("reads the code Supabase's default reset email brings", () => {
    const code = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";
    expect(emailLinkFrom({ code })).toEqual({ code });
  });

  it("ignores anything else", () => {
    expect(emailLinkFrom({ token_hash: hash })).toBeNull();
    expect(emailLinkFrom({ token_hash: hash, type: "signup" })).toBeNull();
    expect(emailLinkFrom({ code: ["a", "b"] })).toBeNull();
    expect(emailLinkFrom({ code: "<script>" })).toBeNull();
    expect(emailLinkFrom({})).toBeNull();
  });
});
