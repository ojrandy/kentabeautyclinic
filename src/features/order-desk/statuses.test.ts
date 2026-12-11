import { describe, expect, it } from "vitest";
import {
  actionsFor,
  statusesFor,
  statusTone,
  tabCount,
  TABS,
  type OrderStatus,
} from "./statuses";

const all: OrderStatus[] = [
  "new",
  "awaiting_quote",
  "awaiting_payment",
  "payment_review",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

describe("tabs", () => {
  it("give every status its own tab, plus To do and All", () => {
    expect(
      TABS.filter((tab) => tab !== "todo" && tab !== "all").sort(),
    ).toEqual([...all].sort());
  });

  it("count To do as the work waiting on the clinic", () => {
    const counts = {
      new: 2,
      payment_review: 1,
      awaiting_quote: 3,
      confirmed: 9,
    };
    expect(tabCount("todo", counts)).toBe(6);
    expect(tabCount("all", counts)).toBe(15);
    expect(tabCount("delivered", counts)).toBe(0);
    expect(statusesFor("all")).toBeNull();
  });
});

describe("actionsFor", () => {
  const actions = (status: OrderStatus, hasPendingProof = false) =>
    actionsFor({ status, hasPendingProof });

  it("offers exactly one next step where advance_order has one", () => {
    expect(actions("new").advanceTo).toBe("confirmed");
    expect(actions("confirmed").advanceTo).toBe("preparing");
    expect(actions("preparing").advanceTo).toBe("out_for_delivery");
    expect(actions("out_for_delivery").advanceTo).toBe("delivered");
    for (const status of [
      "awaiting_quote",
      "awaiting_payment",
      "payment_review",
      "delivered",
      "cancelled",
    ] as const) {
      expect(actions(status).advanceTo).toBeNull();
    }
  });

  it("offers the fee form and the review only in their own status", () => {
    expect(all.filter((status) => actions(status).setQuote)).toEqual([
      "awaiting_quote",
    ]);
    expect(all.filter((status) => actions(status, true).reviewProof)).toEqual([
      "payment_review",
    ]);
    expect(actions("payment_review", false).reviewProof).toBe(false);
  });

  it("allows cancelling until the order is delivered", () => {
    expect(all.filter((status) => !actions(status).cancel)).toEqual([
      "delivered",
      "cancelled",
    ]);
  });
});

it("marks waiting work as a warning and cancelled as danger", () => {
  expect(statusTone("payment_review")).toBe("warning");
  expect(statusTone("cancelled")).toBe("danger");
  expect(statusTone("delivered")).toBe("success");
});
