import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffRow = {
  id: string;
  fullName: string;
  role: "owner" | "staff";
  active: boolean;
  email: string | null;
  /** Null until they first set a password and sign in. */
  lastSignInAt: string | null;
};

/**
 * Everyone with a dashboard profile. Profiles are read as the owner; email
 * addresses and sign-in times live in Supabase Auth, which only the secret
 * key can read. The page calls requireOwner first.
 */
export async function listStaff(): Promise<StaffRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, active, created_at")
    .order("active", { ascending: false })
    .order("role")
    .order("created_at");
  if (error) throw new Error(`Staff: ${error.message}`);

  const admin = createSupabaseAdminClient();
  const logins = await Promise.all(
    data.map((profile) => admin.auth.admin.getUserById(profile.id)),
  );
  return data.map((profile, index) => {
    const user = logins[index]?.data.user;
    return {
      id: profile.id,
      fullName: profile.full_name,
      role: profile.role,
      active: profile.active,
      email: user?.email ?? null,
      lastSignInAt: user?.last_sign_in_at ?? null,
    };
  });
}
