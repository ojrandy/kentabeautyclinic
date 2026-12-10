import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { hashedClientKey, hashOrderToken, isOrderToken, orderToken } =
  await import("./token");

const secret = "a".repeat(64);
const key = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";

describe("order links", () => {
  it("gives the same token for the same key, so a retry finds the order", () => {
    expect(orderToken(key, secret)).toBe(orderToken(key, secret));
  });

  it("gives different tokens for different keys and secrets", () => {
    const other = "7f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";
    expect(orderToken(other, secret)).not.toBe(orderToken(key, secret));
    expect(orderToken(key, "b".repeat(64))).not.toBe(orderToken(key, secret));
  });

  it("makes 256-bit tokens that fit in a link", () => {
    const token = orderToken(key, secret);
    expect(token).toHaveLength(43);
    expect(isOrderToken(token)).toBe(true);
    expect(encodeURIComponent(token)).toBe(token);
  });

  it("stores a hash the orders table accepts, never the token", () => {
    const token = orderToken(key, secret);
    const hash = hashOrderToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
  });

  it("refuses malformed tokens before any lookup", () => {
    for (const value of ["", "abc", "x".repeat(44), `${"a".repeat(42)}/`]) {
      expect(isOrderToken(value)).toBe(false);
    }
  });

  it("keeps addresses out of rate-limit keys", () => {
    const limit = hashedClientKey("create_order", "203.0.113.7", secret);
    expect(limit).toMatch(/^create_order:[0-9a-f]{64}$/);
    expect(limit).not.toContain("203.0.113.7");
  });
});
