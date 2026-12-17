import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  allowed: true,
  rpcError: null as { message: string } | null,
};
const rpc = vi.fn(async () => ({ data: "confirmed", error: state.rpcError }));
const refresh = vi.fn();
const revalidateTag = vi.fn();
const sendEmailsAfterResponse = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh, revalidateTag }));
vi.mock("@/features/catalogue/server/queries", () => ({
  CATALOGUE_TAG: "catalogue",
}));
vi.mock("@/features/admin/server/auth", () => ({
  // The real helper is tested in features/admin; this stands in for its answer.
  requireStaffAction: async () =>
    state.allowed
      ? { ok: true, member: { id: "u1", role: "staff" } }
      : { ok: false, code: "unauthorised" },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ rpc }),
}));
vi.mock("@/lib/email/send", () => ({ sendEmailsAfterResponse }));
vi.mock("./queries", () => ({
  proofScreenshotUrl: async () => "https://signed",
}));

const actions = await import("./actions");
const orderId = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";

beforeEach(() => {
  state.allowed = true;
  state.rpcError = null;
  rpc.mockClear();
  refresh.mockClear();
  revalidateTag.mockClear();
  sendEmailsAfterResponse.mockClear();
});

describe("called directly", () => {
  const calls = [
    () => actions.advanceOrder({ orderId, from: "new" }),
    () => actions.cancelOrder({ orderId, reason: "" }),
    () => actions.setDeliveryQuote({ orderId, feeXaf: 1500 }),
    () => actions.addOrderNote({ orderId, note: "Called" }),
    () => actions.approvePayment({ proofId: orderId, seenMoney: true }),
    () => actions.rejectPayment({ proofId: orderId, reason: "Wrong amount" }),
    () => actions.getProofUrl({ proofId: orderId }),
    () => actions.resendOrderEmail({ emailId: orderId }),
  ];

  it("refuse anyone without an active staff profile, before the database", async () => {
    state.allowed = false;
    for (const call of calls) {
      expect(await call()).toEqual({ ok: false, code: "unauthorised" });
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuse an approval that was not ticked, before the database", async () => {
    const result = await actions.approvePayment({
      proofId: orderId,
      seenMoney: false,
    });
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { seenMoney: "seen" },
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("database answers", () => {
  it("pass the status the page showed, so a double tap moves once", async () => {
    await actions.advanceOrder({ orderId, from: "preparing" });
    expect(rpc).toHaveBeenCalledWith("advance_order", {
      p_order_id: orderId,
      p_from: "preparing",
    });
    expect(refresh).toHaveBeenCalledOnce();
    // The email the move queued is tried once the response has gone.
    expect(sendEmailsAfterResponse).toHaveBeenCalledOnce();
  });

  it("queue a copy of an email, and say when one already waits", async () => {
    await actions.resendOrderEmail({ emailId: orderId });
    expect(rpc).toHaveBeenCalledWith("resend_order_email", {
      p_email_id: orderId,
    });
    expect(sendEmailsAfterResponse).toHaveBeenCalledOnce();

    state.rpcError = { message: "already_queued" };
    expect(await actions.resendOrderEmail({ emailId: orderId })).toEqual({
      ok: false,
      code: "already_queued",
    });
    expect(await actions.resendOrderEmail({ emailId: "nope" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
  });

  it("refresh the page when a colleague got there first", async () => {
    state.rpcError = { message: "invalid_transition" };
    expect(
      await actions.approvePayment({ proofId: orderId, seenMoney: true }),
    ).toEqual({ ok: false, code: "invalid_transition" });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("name a transaction already approved elsewhere", async () => {
    state.rpcError = { message: "duplicate_transaction" };
    expect(
      await actions.approvePayment({ proofId: orderId, seenMoney: true }),
    ).toMatchObject({ code: "duplicate_transaction" });
  });

  it("never pass a raw database error to the page", async () => {
    state.rpcError = { message: 'relation "orders" does not exist' };
    expect(await actions.addOrderNote({ orderId, note: "x" })).toEqual({
      ok: false,
      code: "server_error",
    });
    expect(sendEmailsAfterResponse).not.toHaveBeenCalled();
  });

  it("refresh the shop after a cancel, which returns stock", async () => {
    await actions.cancelOrder({ orderId, reason: "" });
    expect(rpc).toHaveBeenCalledWith("cancel_order", {
      p_order_id: orderId,
      p_reason: undefined,
    });
    expect(revalidateTag).toHaveBeenCalledWith("catalogue", "max");
  });
});
