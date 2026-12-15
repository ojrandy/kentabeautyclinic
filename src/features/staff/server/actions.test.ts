import { beforeEach, describe, expect, it, vi } from "vitest";

const id = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";
const own = "0e8f4c2b-1d3a-4f5e-8b6c-7a9d0e1f2a3b";
const state = {
  role: "owner" as "owner" | "staff" | null,
  updateError: null as { message: string } | null,
  updated: [{ id }],
};
const update = vi.fn(() => ({
  eq: () => ({
    select: async () => ({ data: state.updated, error: state.updateError }),
  }),
}));
const insert = vi.fn(
  async (): Promise<{ error: { code: string; message: string } | null }> => ({
    error: null,
  }),
);
const logins = { users: [] as { id: string; email: string }[] };
const profiles = { found: null as { id: string } | null };
const deleteUser = vi.fn();
const generateLink = vi.fn(async () => ({
  data: {
    user: { id: "new-user" },
    properties: { hashed_token: "hashed-token-123" },
  },
  error: null,
}));
const refresh = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/config/site", () => ({
  siteConfig: { url: "https://shop.example" },
}));
vi.mock("@/features/admin/server/auth", () => ({
  requireOwnerAction: async () =>
    state.role === "owner"
      ? { ok: true, member: { id: own, role: "owner" } }
      : { ok: false, code: "unauthorised" },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: () => ({
      update,
      insert,
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: profiles.found }) }),
      }),
    }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    auth: {
      admin: {
        generateLink,
        deleteUser,
        listUsers: async () => ({ data: logins, error: null }),
      },
    },
  }),
}));

const actions = await import("./actions");

beforeEach(() => {
  state.role = "owner";
  state.updateError = null;
  state.updated = [{ id }];
  logins.users = [];
  profiles.found = null;
  for (const mock of [update, insert, generateLink, refresh, deleteUser]) {
    mock.mockClear();
  }
});

describe("called directly", () => {
  it.each(["staff", null] as const)("refuse %s", async (role) => {
    state.role = role;
    for (const call of [
      () =>
        actions.inviteStaff({
          fullName: "Ama",
          email: "ama@example.com",
          role: "staff",
        }),
      () => actions.makeSignInLink({ id }),
      () => actions.setStaffRole({ id, role: "owner" }),
      () => actions.setStaffActive({ id, active: false }),
    ]) {
      expect(await call()).toEqual({ ok: false, code: "unauthorised" });
    }
    expect(generateLink).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});

describe("inviteStaff", () => {
  it("makes a one-time link to the set-password page, and the profile as the owner", async () => {
    const result = await actions.inviteStaff({
      fullName: " Ama Fon ",
      email: "Ama@Example.com",
      role: "staff",
    });
    expect(result).toEqual({
      ok: true,
      data: {
        email: "ama@example.com",
        link: "https://shop.example/en/admin/set-password?token_hash=hashed-token-123&type=invite",
      },
    });
    expect(insert).toHaveBeenCalledWith({
      id: "new-user",
      full_name: "Ama Fon",
      role: "staff",
    });
  });

  it("refuses someone already on the team without touching their login", async () => {
    logins.users = [{ id: "colleague", email: "ama@example.com" }];
    profiles.found = { id: "colleague" };
    expect(
      await actions.inviteStaff({
        fullName: "Ama",
        email: "ama@example.com",
        role: "staff",
      }),
    ).toMatchObject({ ok: false, code: "already_staff" });
    expect(generateLink).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("gives a login without a profile a reset link, and keeps it if saving fails", async () => {
    logins.users = [{ id: "orphan", email: "ama@example.com" }];
    insert.mockResolvedValueOnce({ error: { code: "42501", message: "x" } });
    await actions.inviteStaff({
      fullName: "Ama",
      email: "ama@example.com",
      role: "staff",
    });
    expect(generateLink).toHaveBeenCalledWith(
      expect.objectContaining({ type: "recovery" }),
    );
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("names a bad email before making anything", async () => {
    expect(
      await actions.inviteStaff({ fullName: "", email: "ama", role: "staff" }),
    ).toMatchObject({
      code: "invalid_input",
      fieldErrors: { fullName: "required", email: "email" },
    });
    expect(generateLink).not.toHaveBeenCalled();
  });
});

describe("changing someone", () => {
  it("refuses the owner's own account, before the database", async () => {
    expect(await actions.setStaffRole({ id: own, role: "staff" })).toEqual({
      ok: false,
      code: "own_account",
    });
    expect(await actions.setStaffActive({ id: own, active: false })).toEqual({
      ok: false,
      code: "own_account",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("says when the clinic would have no owner left", async () => {
    state.updateError = { message: "last_owner" };
    expect(await actions.setStaffRole({ id, role: "staff" })).toEqual({
      ok: false,
      code: "last_owner",
    });
  });

  it("says when the person is gone", async () => {
    state.updated = [];
    expect(await actions.setStaffActive({ id, active: false })).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("deactivates and refreshes the list", async () => {
    expect(await actions.setStaffActive({ id, active: false })).toEqual({
      ok: true,
      data: undefined,
    });
    expect(update).toHaveBeenCalledWith({ active: false });
    expect(refresh).toHaveBeenCalledOnce();
  });
});
