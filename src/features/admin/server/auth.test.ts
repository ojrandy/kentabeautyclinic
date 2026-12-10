import { beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for Supabase. `profile` is what the profiles query returns; it is
// returned even when inactive, so the helpers' own check is tested as well as
// row level security, which would hide it.
type Profile = { role: "owner" | "staff"; active: boolean } | null;
const world = {
  signedIn: false,
  profile: null as Profile,
  password: "right password",
  allowed: true,
};
const signOut = vi.fn(async () => ({ error: null }));

function fakeClient() {
  const user = { sub: "u1", email: "ama@example.com" };
  return {
    auth: {
      getClaims: async () =>
        world.signedIn
          ? { data: { claims: user }, error: null }
          : { data: null, error: new Error("no session") },
      signInWithPassword: async ({ password }: { password: string }) => {
        if (password !== world.password) {
          return { error: { code: "invalid_credentials", status: 400 } };
        }
        world.signedIn = true;
        return { error: null };
      },
      signOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: world.profile && {
              id: "u1",
              full_name: "Ama Ndoh",
              ...world.profile,
            },
          }),
        }),
      }),
    }),
    rpc: async (name: string) => ({
      data: name === "is_staff" ? Boolean(world.profile?.active) : null,
      error: null,
    }),
  };
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => fakeClient(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc: async () => ({ data: world.allowed, error: null }),
  }),
}));
vi.mock("@/lib/orders/token", () => ({
  hashedClientKey: (scope: string) => `${scope}:hash`,
}));
vi.mock("@/lib/utils/client-address", () => ({
  clientAddress: async () => "203.0.113.9",
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/i18n/navigation", () => ({
  redirect: ({ href }: { href: string }) => {
    throw new Error(`redirect ${href}`);
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));

const auth = await import("./auth");
const { signIn } = await import("./auth-actions");

const visitor = () => Object.assign(world, { signedIn: false, profile: null });
const as = (role: "owner" | "staff", active = true) =>
  Object.assign(world, { signedIn: true, profile: { role, active } });

beforeEach(() => {
  visitor();
  world.allowed = true;
  signOut.mockClear();
});

describe("page helpers", () => {
  it("send visitors and deactivated staff to sign in", async () => {
    await expect(auth.requireStaff()).rejects.toThrow(
      "redirect /admin/sign-in",
    );
    as("staff", false);
    await expect(auth.requireStaff()).rejects.toThrow(
      "redirect /admin/sign-in",
    );
    as("owner", false);
    await expect(auth.requireOwner()).rejects.toThrow(
      "redirect /admin/sign-in",
    );
  });

  it("give staff a 404 on owner pages", async () => {
    as("staff");
    await expect(auth.requireStaff()).resolves.toMatchObject({ role: "staff" });
    await expect(auth.requireOwner()).rejects.toThrow("not found");
  });

  it("let the owner in everywhere", async () => {
    as("owner");
    await expect(auth.requireOwner()).resolves.toMatchObject({
      fullName: "Ama Ndoh",
      email: "ama@example.com",
    });
  });
});

describe("action helpers", () => {
  const refused = { ok: false, code: "unauthorised" };

  it("refuse visitors and deactivated accounts", async () => {
    expect(await auth.requireStaffAction()).toEqual(refused);
    as("staff", false);
    expect(await auth.requireStaffAction()).toEqual(refused);
    as("owner", false);
    expect(await auth.requireOwnerAction()).toEqual(refused);
  });

  it("refuse staff owner actions", async () => {
    as("staff");
    expect(await auth.requireStaffAction()).toMatchObject({ ok: true });
    expect(await auth.requireOwnerAction()).toEqual(refused);
  });

  it("allow the owner both", async () => {
    as("owner");
    expect(await auth.requireStaffAction()).toMatchObject({ ok: true });
    expect(await auth.requireOwnerAction()).toMatchObject({ ok: true });
  });
});

describe("signIn", () => {
  const form = (password = world.password) => {
    const data = new FormData();
    data.set("email", "ama@example.com");
    data.set("password", password);
    return data;
  };

  it("sends active staff to the dashboard", async () => {
    world.profile = { role: "staff", active: true };
    await expect(signIn(null, form())).rejects.toThrow("redirect /admin");
  });

  it("refuses a wrong password without saying which part was wrong", async () => {
    world.profile = { role: "staff", active: true };
    expect(await signIn(null, form("wrong"))).toEqual({
      ok: false,
      code: "invalid_credentials",
    });
  });

  it("signs a deactivated account straight out again", async () => {
    world.profile = { role: "staff", active: false };
    expect(await signIn(null, form())).toEqual({
      ok: false,
      code: "unauthorised",
    });
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("refuses a login with no profile", async () => {
    expect(await signIn(null, form())).toMatchObject({ code: "unauthorised" });
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("stops before Supabase once the limit is reached", async () => {
    world.allowed = false;
    world.profile = { role: "owner", active: true };
    expect(await signIn(null, form())).toEqual({
      ok: false,
      code: "rate_limited",
    });
    expect(world.signedIn).toBe(false);
  });
});
