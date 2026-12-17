import { describe, expect, it, vi } from "vitest";
import { sampleOrder } from "@/emails/fixtures";
import {
  deliverDue,
  type DeliveryDeps,
  type Failure,
  type Message,
  type OutboxRow,
} from "./deliver";

/**
 * An outbox that behaves like the database's: a claim takes due rows that
 * no other run holds, and only the run holding a claim records the result.
 */
function fakeOutbox(count: number) {
  type Stored = OutboxRow & { status: string; dueAt: number; error?: string };
  let clock = 0;
  const rows: Stored[] = Array.from({ length: count }, (_, index) => ({
    id: `email-${index}`,
    claimId: "",
    template: "order-received-customer",
    orderId: `order-${index}`,
    recipient: `customer${index}@example.com`,
    locale: "en",
    payload: {},
    attempts: 0,
    status: "queued",
    dueAt: 0,
  }));
  let claims = 0;

  const store: Pick<DeliveryDeps, "claim" | "finish" | "prepare"> = {
    async claim(limit) {
      // Let another run interleave, as concurrent requests do.
      await Promise.resolve();
      const claimId = `claim-${(claims += 1)}`;
      const due = rows
        .filter((row) => row.status === "queued" && row.dueAt <= clock)
        .slice(0, limit);
      for (const row of due) {
        Object.assign(row, {
          status: "sending",
          claimId,
          attempts: row.attempts + 1,
        });
      }
      return due.map((row) => ({ ...row }));
    },
    async finish(row, failure) {
      const stored = rows.find((item) => item.id === row.id)!;
      if (stored.claimId !== row.claimId || stored.status !== "sending")
        return false;
      if (!failure) stored.status = "sent";
      else if (failure.permanent || stored.attempts >= 8)
        stored.status = "failed";
      else Object.assign(stored, { status: "queued", dueAt: clock + 1 });
      stored.error = failure?.error;
      return true;
    },
    async prepare(row) {
      return {
        ok: true,
        to: row.recipient,
        context: { locale: row.locale, whatsapp: "+237675527368" },
        content: {
          template: "order-received-customer",
          order: sampleOrder("en"),
        },
      };
    },
  };
  return { rows, store, tick: () => (clock += 1) };
}

function recorder(fail: (call: number) => Failure | null = () => null) {
  const sent: { message: Message; key: string }[] = [];
  let calls = 0;
  const send: DeliveryDeps["send"] = async (message, key) => {
    calls += 1;
    await Promise.resolve();
    const failure = fail(calls);
    if (failure) return failure;
    sent.push({ message, key });
    return { ok: true };
  };
  return { sent, send };
}

const base = {
  from: "Kenta Beauty Clinic <orders@example.com>",
  testAddress: null,
};

describe("deliverDue", () => {
  it("keeps an email queued while Resend fails, and sends it on a later run", async () => {
    const outbox = fakeOutbox(1);
    let down = true;
    const transport = recorder(() =>
      down
        ? { ok: false, error: "resend:internal_server_error", permanent: false }
        : null,
    );
    const deps = { ...base, ...outbox.store, send: transport.send };

    expect(await deliverDue(deps)).toEqual({ sent: 0, retrying: 1, failed: 0 });
    expect(outbox.rows[0]).toMatchObject({
      status: "queued",
      error: "resend:internal_server_error",
    });
    // Not due again until its wait has passed.
    expect(await deliverDue(deps)).toEqual({ sent: 0, retrying: 0, failed: 0 });

    down = false;
    outbox.tick();
    expect(await deliverDue(deps)).toEqual({ sent: 1, retrying: 0, failed: 0 });
    expect(outbox.rows[0]?.status).toBe("sent");
    expect(transport.sent).toHaveLength(1);
    // Every attempt at one row carries the same key, so Resend sends it once.
    expect(transport.sent[0]?.key).toBe("outbox-email-0");
  });

  it("sends each email once when runs overlap", async () => {
    const outbox = fakeOutbox(25);
    const transport = recorder();
    const deps = { ...base, ...outbox.store, send: transport.send };
    const reports = await Promise.all([
      deliverDue(deps, { batch: 3 }),
      deliverDue(deps, { batch: 3 }),
      deliverDue(deps, { batch: 3 }),
    ]);
    expect(reports.reduce((sum, report) => sum + report.sent, 0)).toBe(25);
    const recipients = transport.sent.map((item) => item.message.to);
    expect(recipients).toHaveLength(25);
    expect(new Set(recipients).size).toBe(25);
  });

  it("does not retry a message Resend refused", async () => {
    const outbox = fakeOutbox(1);
    const transport = recorder(() => ({
      ok: false,
      error: "resend:validation_error",
      permanent: true,
    }));
    const report = await deliverDue({
      ...base,
      ...outbox.store,
      send: transport.send,
    });
    expect(report).toEqual({ sent: 0, retrying: 0, failed: 1 });
    expect(outbox.rows[0]?.status).toBe("failed");
  });

  it("sends only to the test address outside production, saying who it was for", async () => {
    const outbox = fakeOutbox(2);
    const transport = recorder();
    await deliverDue({
      ...base,
      ...outbox.store,
      send: transport.send,
      testAddress: "developer@example.com",
    });
    expect(transport.sent.map((item) => item.message.to)).toEqual([
      "developer@example.com",
      "developer@example.com",
    ]);
    expect(transport.sent[0]?.message.subject).toMatch(/^\[Test\] /);
    expect(transport.sent[0]?.message.text).toContain("customer0@example.com");
  });

  it("waits for the clinic's order address instead of dropping the email", async () => {
    const outbox = fakeOutbox(1);
    const transport = recorder();
    const prepare: DeliveryDeps["prepare"] = async (row) => ({
      ...(await outbox.store.prepare(row)),
      ok: true,
      to: null,
      context: { locale: "en", whatsapp: "+237675527368" },
      content: { template: "order-received-clinic", order: sampleOrder("en") },
    });
    const report = await deliverDue({
      ...base,
      ...outbox.store,
      prepare,
      send: transport.send,
    });
    expect(report.retrying).toBe(1);
    expect(outbox.rows[0]?.error).toBe("no_clinic_address");
    expect(transport.sent).toEqual([]);
  });

  it("finishes a row whose preparation throws, without recording the message", async () => {
    const outbox = fakeOutbox(1);
    const send = vi.fn();
    const prepare = async () => {
      throw new Error("customer@example.com broke something");
    };
    await deliverDue({ ...base, ...outbox.store, prepare, send });
    expect(send).not.toHaveBeenCalled();
    expect(outbox.rows[0]).toMatchObject({
      status: "queued",
      error: "unexpected",
    });
  });

  it("stops at the limit", async () => {
    const outbox = fakeOutbox(30);
    const transport = recorder();
    const report = await deliverDue(
      { ...base, ...outbox.store, send: transport.send },
      { max: 12, batch: 5 },
    );
    expect(report.sent).toBe(12);
  });
});
