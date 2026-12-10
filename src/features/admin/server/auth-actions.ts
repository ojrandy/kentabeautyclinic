"use server";

import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { getLocale } from "next-intl/server";
import { siteConfig } from "@/config/site";
import { redirect } from "@/i18n/navigation";
import { hashedClientKey } from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientAddress } from "@/lib/utils/client-address";
import type { Database } from "@/types/database";
import {
  fieldErrorsOf,
  resetRequestSchema,
  setPasswordSchema,
  signInSchema,
} from "../schemas";

export type AuthCode =
  | "invalid_input"
  | "invalid_credentials"
  | "unauthorised"
  | "rate_limited"
  | "link_expired"
  | "weak_password"
  | "same_password"
  | "server_error";

export type AuthState =
  | null
  | { ok: true }
  | {
      ok: false;
      code: AuthCode;
      fieldErrors?: Record<string, string>;
      linkUsed?: boolean;
    };

const SIGN_IN_LIMIT = { count: 5, seconds: 900 };
const RESET_LIMIT = { count: 5, seconds: 900 };

/** Counts an attempt. Null when the count could not be made. */
async function allowed(
  scope: string,
  subject: string,
  limit: typeof SIGN_IN_LIMIT,
) {
  const { data, error } = await createSupabaseAdminClient().rpc(
    "check_rate_limit",
    {
      p_key: hashedClientKey(scope, subject),
      p_limit: limit.count,
      p_window_seconds: limit.seconds,
    },
  );
  return error ? null : data;
}

/** Whether the client's signed-in user has an active staff or owner profile. */
async function isActiveStaff(supabase: SupabaseClient<Database>) {
  const { data } = await supabase.rpc("is_staff");
  return data === true;
}

function authFailure(error: AuthError): AuthCode {
  if (error.code === "over_request_rate_limit") return "rate_limited";
  if (error.code === "over_email_send_rate_limit") return "rate_limited";
  if (error.code === "weak_password") return "weak_password";
  if (error.code === "same_password") return "same_password";
  return (error.status ?? 500) >= 500 ? "server_error" : "invalid_credentials";
}

async function toDashboard(): Promise<never> {
  return redirect({ href: "/admin", locale: await getLocale() });
}

export async function signIn(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const parsed = signInSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const { email, password } = parsed.data;

  // Per account and address, so a stranger cannot lock the owner out.
  const permitted = await allowed(
    "admin_sign_in",
    `${email}|${await clientAddress()}`,
    SIGN_IN_LIMIT,
  );
  if (permitted === null) return { ok: false, code: "server_error" };
  if (!permitted) return { ok: false, code: "rate_limited" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { ok: false, code: authFailure(error) };

  if (!(await isActiveStaff(supabase))) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, code: "unauthorised" };
  }
  return toDashboard();
}

export async function signOut(): Promise<never> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  return redirect({ href: "/admin/sign-in", locale: await getLocale() });
}

/**
 * Emails a reset link if the address has an account. The answer is the same
 * either way, so the form cannot be used to find out who works here.
 */
export async function requestPasswordReset(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const parsed = resetRequestSchema.safeParse({ email: form.get("email") });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const permitted = await allowed(
    "password_reset",
    await clientAddress(),
    RESET_LIMIT,
  );
  if (permitted === null) return { ok: false, code: "server_error" };
  if (!permitted) return { ok: false, code: "rate_limited" };

  const supabase = await createSupabaseServerClient();
  const locale = await getLocale();
  // The email template builds the link from this address and the token hash.
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo: `${siteConfig.url}/${locale}/admin/set-password` },
  );
  if (error) {
    const code = authFailure(error);
    if (code === "rate_limited" || code === "server_error") {
      return { ok: false, code };
    }
  }
  return { ok: true };
}

/**
 * Chooses a password from an invitation or reset email, or for someone who
 * is already signed in. The link's token is used only when the password
 * passes our own checks, so a typo does not spend the link.
 */
export async function setPassword(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const parsed = setPasswordSchema.safeParse({
    password: form.get("password"),
    confirm: form.get("confirm"),
    tokenHash: form.get("tokenHash") || undefined,
    type: form.get("type") || undefined,
    code: form.get("code") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    if (fieldErrors.tokenHash || fieldErrors.code) {
      return { ok: false, code: "link_expired" };
    }
    return { ok: false, code: "invalid_input", fieldErrors };
  }
  const { password, tokenHash, type, code } = parsed.data;
  const supabase = await createSupabaseServerClient();

  // Never fall back to a session already in this browser: it may belong to
  // someone else, whose password this would change.
  const linked =
    tokenHash && type
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : null;
  if (linked) {
    const { error } = linked;
    if (error) {
      const failed = (error.status ?? 500) >= 500;
      return { ok: false, code: failed ? "server_error" : "link_expired" };
    }
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, code: "link_expired" };

  if (!(await isActiveStaff(supabase))) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, code: "unauthorised" };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const code = authFailure(error);
    return {
      ok: false,
      code: code === "invalid_credentials" ? "server_error" : code,
      // The link is spent and the person is signed in: try again without it.
      linkUsed: Boolean(linked),
    };
  }
  return toDashboard();
}
