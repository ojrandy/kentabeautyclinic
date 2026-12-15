"use server";

import type { PostgrestError, User } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { getLocale } from "next-intl/server";
import { siteConfig } from "@/config/site";
import { requireOwnerAction } from "@/features/admin/server/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activeSchema, inviteSchema, memberSchema, roleSchema } from "../schemas";

export type StaffCode =
  | "invalid_input"
  | "unauthorised"
  | "not_found"
  | "already_staff"
  | "own_account"
  | "last_owner"
  | "server_error";

export type StaffResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: StaffCode; fieldErrors?: Record<string, string> };

/** A one-time link to the set-password page, and whom it signs in. */
export type SignInLink = { link: string; email: string };

function failure(error: PostgrestError): StaffResult<never> {
  if (error.message === "last_owner") return { ok: false, code: "last_owner" };
  return { ok: false, code: "server_error" };
}

/**
 * Makes the link the person opens to choose their password. A new address
 * gets an invitation, which creates the login; an existing login gets a reset
 * link. No email is sent: the owner passes the link on (emails come in 4.5).
 * The link works once, within the hour.
 */
async function signInLink(
  email: string,
  type: "invite" | "recovery",
): Promise<{ user: User; link: string } | { error: "failed" }> {
  const redirectTo = new URL(
    `/${await getLocale()}/admin/set-password`,
    siteConfig.url,
  ).toString();
  const { data, error } = await createSupabaseAdminClient().auth.admin.generateLink(
    { type, email, options: { redirectTo } },
  );
  if (error) return { error: "failed" };
  const link = new URL(redirectTo);
  link.searchParams.set("token_hash", data.properties.hashed_token);
  link.searchParams.set("type", type);
  return { user: data.user, link: link.toString() };
}

/**
 * The login for an address: null when there is none, undefined when Supabase
 * could not be asked. Staff logins are few, so one page holds them all.
 */
async function loginFor(email: string): Promise<User | null | undefined> {
  const { data, error } = await createSupabaseAdminClient().auth.admin.listUsers(
    { perPage: 1000 },
  );
  if (error) return undefined;
  return data.users.find((user) => user.email?.toLowerCase() === email) ?? null;
}

export async function inviteStaff(
  input: unknown,
): Promise<StaffResult<SignInLink>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field && !(field in fieldErrors)) fieldErrors[field] = issue.message;
    }
    return { ok: false, code: "invalid_input", fieldErrors };
  }
  const access = await requireOwnerAction();
  if (!access.ok) return access;
  const { email, fullName, role } = parsed.data;
  const supabase = await createSupabaseServerClient();

  // Look the address up first: Supabase answers a second invitation to a
  // login that has not signed in yet with a fresh link for the same login,
  // so the invitation alone cannot tell a new person from a colleague.
  const existing = await loginFor(email);
  if (existing === undefined) return { ok: false, code: "server_error" };
  if (existing) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", existing.id)
      .maybeSingle();
    if (profile) {
      return {
        ok: false,
        code: "already_staff",
        fieldErrors: { email: "alreadyStaff" },
      };
    }
  }
  // A login without a profile gets a reset link; a new address an invitation.
  const made = await signInLink(email, existing ? "recovery" : "invite");
  if ("error" in made) return { ok: false, code: "server_error" };
  const created = !existing;

  // As the owner, so the audit log names who added them.
  const { error } = await supabase
    .from("profiles")
    .insert({ id: made.user.id, full_name: fullName, role });
  if (error) {
    // Only a login made just now is removed again.
    if (created) {
      await createSupabaseAdminClient().auth.admin.deleteUser(made.user.id);
    }
    // Someone added the same person a moment ago.
    if (error.code === "23505") {
      return {
        ok: false,
        code: "already_staff",
        fieldErrors: { email: "alreadyStaff" },
      };
    }
    return failure(error);
  }
  refresh();
  return { ok: true, data: { link: made.link, email } };
}

/** A fresh link for someone whose invitation expired or who forgot. */
export async function makeSignInLink(
  input: unknown,
): Promise<StaffResult<SignInLink>> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const access = await requireOwnerAction();
  if (!access.ok) return access;

  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, active")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!profile?.active) return { ok: false, code: "not_found" };
  const { data } = await createSupabaseAdminClient().auth.admin.getUserById(
    profile.id,
  );
  const email = data.user?.email;
  if (!email) return { ok: false, code: "not_found" };

  const made = await signInLink(email, "recovery");
  if ("error" in made) return { ok: false, code: "server_error" };
  return { ok: true, data: { link: made.link, email } };
}

/**
 * Changes a profile as the owner. The database refuses to leave no active
 * owner (`last_owner`). Owners change their own account through another
 * owner, so nobody locks themselves out by a slip.
 */
async function updateMember(
  id: string,
  change: { role: "owner" | "staff" } | { active: boolean },
): Promise<StaffResult> {
  const access = await requireOwnerAction();
  if (!access.ok) return access;
  if (access.member.id === id) return { ok: false, code: "own_account" };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .update(change)
    .eq("id", id)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, code: "not_found" };
  refresh();
  return { ok: true, data: undefined };
}

export async function setStaffRole(input: unknown): Promise<StaffResult> {
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return updateMember(parsed.data.id, { role: parsed.data.role });
}

/**
 * Deactivates or restores someone. A deactivated account loses access on its
 * next request, because every page, action and policy checks `active`.
 */
export async function setStaffActive(input: unknown): Promise<StaffResult> {
  const parsed = activeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return updateMember(parsed.data.id, { active: parsed.data.active });
}
