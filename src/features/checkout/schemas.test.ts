import { describe, expect, it } from "vitest";
import { orderInputSchema, paymentMethodsFor } from "./schemas";

const buea = { codAllowed: true };
const elsewhere = { codAllowed: false };

describe("paymentMethodsFor", () => {
  it("offers cash on delivery only where the zone allows it", () => {
    expect(paymentMethodsFor(buea, [])).toEqual(["cash_on_delivery"]);
    expect(paymentMethodsFor(elsewhere, [])).toEqual([]);
  });

  it("offers mobile money only with an active account", () => {
    expect(paymentMethodsFor(elsewhere, ["orange_money"])).toEqual([
      "orange_money",
    ]);
    expect(paymentMethodsFor(buea, ["orange_money", "mtn_momo"])).toEqual([
      "mtn_momo",
      "orange_money",
      "cash_on_delivery",
    ]);
  });

  it("offers nothing before a zone is chosen", () => {
    expect(paymentMethodsFor(undefined, ["mtn_momo"])).toEqual([]);
  });
});

const valid = {
  name: "  Ama Ndoh ",
  phone: "6 75 52 73 68",
  email: "",
  zoneId: "817eec18-7319-56f9-b0c0-d6f0c800bbbc",
  address: "Molyko, near the junction",
  note: "",
  paymentMethod: "cash_on_delivery",
  items: [
    {
      kind: "variant",
      id: "00000000-0000-4000-8000-000000000001",
      quantity: 2,
    },
  ],
  idempotencyKey: "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a",
  locale: "fr",
  website: "",
};

describe("orderInputSchema", () => {
  it("accepts a normal order and trims what was typed", () => {
    const parsed = orderInputSchema.parse(valid);
    expect(parsed.name).toBe("Ama Ndoh");
  });

  it("drops any price sent with the items", () => {
    const parsed = orderInputSchema.parse({
      ...valid,
      subtotalXaf: 1,
      items: [{ ...valid.items[0], priceXaf: 1, unit_price_xaf: 1 }],
    });
    expect(parsed.items[0]).toEqual(valid.items[0]);
    expect(parsed).not.toHaveProperty("subtotalXaf");
  });

  it.each([
    ["name", { name: " " }, "required"],
    ["phone", { phone: "12" }, "phone"],
    ["email", { email: "ama@" }, "email"],
    ["zoneId", { zoneId: "" }, "zone"],
    ["address", { address: "" }, "required"],
    ["address", { address: "x".repeat(501) }, "tooLong"],
    ["paymentMethod", { paymentMethod: "bitcoin" }, "paymentMethod"],
  ])("names the problem with %s", (field, change, message) => {
    const result = orderInputSchema.safeParse({ ...valid, ...change });
    expect(result.success).toBe(false);
    const issue = result.error!.issues.find((i) => i.path[0] === field);
    expect(issue?.message).toBe(message);
  });

  it.each([
    ["an empty cart", { items: [] }],
    [
      "a quantity over the limit",
      { items: [{ ...valid.items[0], quantity: 21 }] },
    ],
    [
      "a fractional quantity",
      { items: [{ ...valid.items[0], quantity: 1.5 }] },
    ],
    ["a bad ID", { items: [{ ...valid.items[0], id: "x" }] }],
    ["a missing key", { idempotencyKey: "" }],
    ["another language", { locale: "de" }],
  ])("refuses %s", (_, change) => {
    expect(orderInputSchema.safeParse({ ...valid, ...change }).success).toBe(
      false,
    );
  });

  it("accepts an optional email when it looks like one", () => {
    expect(
      orderInputSchema.safeParse({ ...valid, email: "ama@example.cm" }).success,
    ).toBe(true);
  });
});
