import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  role: "owner" as "owner" | "staff" | null,
  allowedAttempt: true,
  passwordError: null as { status: number; code?: string } | null,
  rpcError: null as { message: string; code?: string } | null,
};
const serverRpc = vi.fn(async (name: string) => ({
  data:
    name === "save_delivery_zone"
      ? [{ id: "z1", updated_at: "2026-12-15T10:00:00.000Z" }]
      : name === "save_site_settings"
        ? "2026-12-15T10:00:00.000Z"
        : null,
  error: state.rpcError,
}));
const adminRpc = vi.fn(async (name: string) =>
  name === "check_rate_limit"
    ? { data: state.allowedAttempt, error: null }
    : {
        data: [
          { id: "a1", updated_at: "2026-12-15T10:00:00.000Z", changed: true },
        ],
        error: state.rpcError,
      },
);
const signInWithPassword = vi.fn(async () => ({ error: state.passwordError }));
const signOut = vi.fn(async () => ({ error: null }));
const refresh = vi.fn();
const updateTag = vi.fn();
const sendEmailsAfterResponse = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh, updateTag }));
vi.mock("@/lib/email/send", () => ({ sendEmailsAfterResponse }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "fr" }));
vi.mock("@/features/catalogue/server/queries", () => ({
  CATALOGUE_TAG: "catalogue",
}));
vi.mock("@/features/admin/server/auth", () => ({
  // The real helper is tested in features/admin; this stands in for its answer.
  requireOwnerAction: async () =>
    state.role === "owner"
      ? {
          ok: true,
          member: { id: "o1", email: "owner@example.com", role: "owner" },
        }
      : { ok: false, code: "unauthorised" },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ rpc: serverRpc }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ rpc: adminRpc }),
}));
vi.mock("@/lib/orders/token", () => ({
  hashedClientKey: (scope: string, subject: string) => `${scope}:${subject}`,
}));
vi.mock("@/lib/supabase/env", () => ({
  getPublicEnv: () => ({
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "key",
  }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword, signOut } }),
}));

const actions = await import("./actions");

const account = {
  values: {
    method: "mtn_momo",
    number: "675 527 368",
    accountName: "Kenta Beauty",
    active: true,
  },
  updatedAt: null,
  password: "a-good-password",
};
const zone = {
  values: {
    nameEn: "Limbe",
    nameFr: "Limbé",
    mode: "fixed",
    fee: "1500",
    codAllowed: true,
    active: true,
  },
};
const clinic = {
  updatedAt: "2026-12-15T09:00:00.000Z",
  values: {
    orderEmail: "",
    whatsapp: ["675527368"],
    announcementEn: "",
    announcementFr: "",
  },
};

beforeEach(() => {
  state.role = "owner";
  state.allowedAttempt = true;
  state.passwordError = null;
  state.rpcError = null;
  for (const mock of [serverRpc, adminRpc, signInWithPassword, signOut]) {
    mock.mockClear();
  }
  refresh.mockClear();
  updateTag.mockClear();
  sendEmailsAfterResponse.mockClear();
});

describe("called directly", () => {
  it.each(["staff", null] as const)(
    "refuse %s before any password check or database call",
    async (role) => {
      state.role = role;
      for (const call of [
        () => actions.savePaymentAccount(account),
        () => actions.saveDeliveryZone(zone),
        () =>
          actions.orderDeliveryZones({
            ids: ["6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a"],
          }),
        () => actions.saveClinicDetails(clinic),
      ]) {
        expect(await call()).toEqual({ ok: false, code: "unauthorised" });
      }
      expect(signInWithPassword).not.toHaveBeenCalled();
      expect(serverRpc).not.toHaveBeenCalled();
      expect(adminRpc).not.toHaveBeenCalled();
    },
  );
});

describe("savePaymentAccount", () => {
  it("checks the password on a separate session, ends only that one, then saves", async () => {
    const result = await actions.savePaymentAccount(account);
    expect(result).toEqual({
      ok: true,
      data: { changed: true, updatedAt: "2026-12-15T10:00:00.000Z" },
    });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "owner@example.com",
      password: "a-good-password",
    });
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    // The clinic's alert goes out once the response has gone.
    expect(sendEmailsAfterResponse).toHaveBeenCalledOnce();
    expect(adminRpc).toHaveBeenLastCalledWith("save_payment_account", {
      p_actor: "o1",
      p_method: "mtn_momo",
      p_number: "675527368",
      p_account_name: "Kenta Beauty",
      p_active: true,
      p_updated_at: null,
      p_locale: "fr",
    });
    expect(updateTag).toHaveBeenCalledWith("payment-accounts");
  });

  it("saves nothing with a wrong password", async () => {
    state.passwordError = { status: 400, code: "invalid_credentials" };
    expect(await actions.savePaymentAccount(account)).toEqual({
      ok: false,
      code: "wrong_password",
      fieldErrors: { password: "wrongPassword" },
    });
    expect(adminRpc).not.toHaveBeenCalledWith(
      "save_payment_account",
      expect.anything(),
    );
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("stops guessing after the limit, before checking the password", async () => {
    state.allowedAttempt = false;
    expect(await actions.savePaymentAccount(account)).toEqual({
      ok: false,
      code: "rate_limited",
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("needs a password and a real mobile number, before anything else", async () => {
    const result = await actions.savePaymentAccount({
      ...account,
      values: { ...account.values, number: "12345" },
    });
    expect(result).toMatchObject({
      code: "invalid_input",
      fieldErrors: { number: "momoNumber" },
    });
    expect(
      await actions.savePaymentAccount({ ...account, password: "" }),
    ).toMatchObject({ code: "invalid_input" });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("refreshes the page when someone saved first", async () => {
    state.rpcError = { message: "edited_elsewhere" };
    expect(await actions.savePaymentAccount(account)).toEqual({
      ok: false,
      code: "edited_elsewhere",
    });
    expect(refresh).toHaveBeenCalledOnce();
  });
});

describe("saveDeliveryZone", () => {
  it("sends whole FCFA and expires the catalogue, which carries zones", async () => {
    await actions.saveDeliveryZone({
      ...zone,
      values: { ...zone.values, fee: "1 500" },
    });
    expect(serverRpc).toHaveBeenCalledWith("save_delivery_zone", {
      p_zone: expect.objectContaining({ fee_xaf: 1500, cod_allowed: true }),
    });
    expect(updateTag).toHaveBeenCalledWith("catalogue");
  });

  it("turns an unknown database error into server_error", async () => {
    state.rpcError = { message: "boom" };
    expect(await actions.saveDeliveryZone(zone)).toEqual({
      ok: false,
      code: "server_error",
    });
  });
});

describe("saveClinicDetails", () => {
  it("stores numbers in E.164 and expires the site's contact details", async () => {
    await actions.saveClinicDetails(clinic);
    expect(serverRpc).toHaveBeenCalledWith(
      "save_site_settings",
      expect.objectContaining({ p_whatsapp_numbers: ["+237675527368"] }),
    );
    expect(updateTag).toHaveBeenCalledWith("clinic");
  });
});
