import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  createTestDatabase,
  visitor,
  type Caller,
  type TestDatabase,
} from "./helpers";

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.orderInReview("DESK0001");
  await db.orderInReview("DESK0002");
});
afterAll(() => db.close());

describe("staff_names", () => {
  const userId = (caller: Caller) =>
    caller.role === "authenticated" ? caller.userId : "";
  const ids = () => [userId(db.people.owner), userId(db.people.staff)];

  test("gives staff their colleagues' names, and nothing else", async () => {
    const rows = await db.as(
      db.people.staff,
      "select * from staff_names($1::uuid[])",
      [ids()],
    );
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0]!).sort()).toEqual(["full_name", "id"]);
  });

  test("gives nothing to a deactivated account or a login with no profile", async () => {
    for (const caller of [db.people.formerStaff, db.people.stranger]) {
      expect(
        await db.as(caller, "select * from staff_names($1::uuid[])", [ids()]),
      ).toEqual([]);
    }
  });

  test("cannot be called by visitors", async () => {
    await expect(
      db.as(visitor, "select * from staff_names($1::uuid[])", [ids()]),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("order_status_counts", () => {
  test("counts every order for staff", async () => {
    const rows = await db.as<{ status: string; count: string }>(
      db.people.staff,
      "select * from order_status_counts()",
    );
    expect(rows).toEqual([{ status: "payment_review", count: "2" }]);
  });

  test("counts nothing for a deactivated account", async () => {
    expect(
      await db.as(db.people.formerStaff, "select * from order_status_counts()"),
    ).toEqual([]);
  });

  test("cannot be called by visitors", async () => {
    await expect(
      db.as(visitor, "select * from order_status_counts()"),
    ).rejects.toThrow(/permission denied/);
  });
});
