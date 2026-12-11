import { describe, expect, it } from "vitest";
import {
  approveSchema,
  listHref,
  parseListParams,
  quoteSchema,
  rejectSchema,
  searchTerm,
} from "./schemas";

const id = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";

describe("searchTerm", () => {
  it("keeps names, numbers and phone marks", () => {
    expect(searchTerm("  Ama   Ndoh ")).toBe("Ama Ndoh");
    expect(searchTerm("KBC-000041")).toBe("KBC-000041");
    expect(searchTerm("+237 675 52")).toBe("+237 675 52");
    expect(searchTerm("Hélène N'Dong")).toBe("Hélène N'Dong");
  });

  it("drops what could change a filter or act as a wildcard", () => {
    expect(searchTerm('a"),status.eq.new,(b')).toBe("a status.eq.new b");
    expect(searchTerm("100%_*\\")).toBe("100");
    expect(searchTerm(["x"])).toBe("");
  });
});

describe("parseListParams", () => {
  it("opens on To do, and searches every order", () => {
    expect(parseListParams({})).toEqual({ tab: "todo", q: "", page: 1 });
    expect(parseListParams({ q: "ama" }).tab).toBe("all");
    expect(parseListParams({ q: "ama", status: "delivered" }).tab).toBe(
      "delivered",
    );
  });

  it("ignores an unknown tab and a bad page", () => {
    expect(parseListParams({ status: "hacked", page: "-3" })).toEqual({
      tab: "todo",
      q: "",
      page: 1,
    });
    expect(parseListParams({ page: ["4", "9"] }).page).toBe(4);
  });

  it("round-trips through the address", () => {
    expect(listHref({ tab: "todo" })).toBe("/admin/orders");
    expect(listHref({ tab: "delivered", page: 2 })).toBe(
      "/admin/orders?status=delivered&page=2",
    );
    expect(listHref({ tab: "all", q: "ama" })).toBe(
      "/admin/orders?status=all&q=ama",
    );
  });
});

describe("action schemas", () => {
  it("refuse an approval without the ticked statement", () => {
    expect(
      approveSchema.safeParse({ proofId: id, seenMoney: false }).success,
    ).toBe(false);
    expect(approveSchema.safeParse({ proofId: id }).success).toBe(false);
    expect(
      approveSchema.safeParse({ proofId: id, seenMoney: true }).success,
    ).toBe(true);
  });

  it("need a reason the customer can read to reject", () => {
    expect(rejectSchema.safeParse({ proofId: id, reason: "   " }).success).toBe(
      false,
    );
    expect(
      rejectSchema.safeParse({ proofId: id, reason: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("take a fee in whole FCFA only", () => {
    expect(quoteSchema.parse({ orderId: id, feeXaf: "1500" }).feeXaf).toBe(
      1500,
    );
    for (const feeXaf of ["1500.5", "-1", "", "10000001", "abc"]) {
      expect(quoteSchema.safeParse({ orderId: id, feeXaf }).success).toBe(
        false,
      );
    }
  });
});
