import "server-only";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StaffMember } from "../types";

/** The verified session in this request's cookies, if any. */
const getSession = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  return error || !data ? null : { supabase, data };
});

/** The email of whoever is signed in, staff or not. */
export async function getSignedInEmail() {
  const email = (await getSession())?.data.claims.email;
  return typeof email === "string" ? email : null;
}

/**
 * The signed-in person, if they have an active staff or owner profile. A
 * deactivated profile is invisible to its owner under row level security, so
 * a deactivated account loses access on its next request. Read once per
 * request.
 */
export const getStaffMember = cache(async (): Promise<StaffMember | null> => {
  const session = await getSession();
  if (!session) return null;
  const { supabase, data } = session;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, active")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (!profile?.active) return null;

  return {
    id: profile.id,
    email: typeof data.claims.email === "string" ? data.claims.email : "",
    fullName: profile.full_name,
    role: profile.role,
  };
});

/** For dashboard pages. Anyone without access is sent to sign in. */
export async function requireStaff(): Promise<StaffMember> {
  const member = await getStaffMember();
  if (!member) {
    return redirect({ href: "/admin/sign-in", locale: await getLocale() });
  }
  return member;
}

/** For owner pages. Staff get the same 404 as a page that does not exist. */
export async function requireOwner(): Promise<StaffMember> {
  const member = await requireStaff();
  if (member.role !== "owner") notFound();
  return member;
}

export type Authorised =
  { ok: true; member: StaffMember } | { ok: false; code: "unauthorised" };

/**
 * For server actions, which can be called directly without the page. Call it
 * first, and return the refusal as the action's result.
 */
export async function requireStaffAction(): Promise<Authorised> {
  const member = await getStaffMember();
  return member ? { ok: true, member } : { ok: false, code: "unauthorised" };
}

export async function requireOwnerAction(): Promise<Authorised> {
  const member = await getStaffMember();
  return member?.role === "owner"
    ? { ok: true, member }
    : { ok: false, code: "unauthorised" };
}
