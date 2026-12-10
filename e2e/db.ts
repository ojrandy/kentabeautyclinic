import { createClient } from "@supabase/supabase-js";
import { join } from "node:path";

// Browser tests that need orders write them to the linked development
// project under "E2E Test" names, and delete exactly those afterwards.
process.loadEnvFile(join(process.cwd(), ".env.local"));

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const db = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

export const testName = (label: string) =>
  `E2E Test ${label} ${Math.random().toString(36).slice(2, 8)}`;

/** Deletes the named test orders, their rows and their uploaded files. */
export async function deleteTestOrders(names: string[]) {
  if (names.length === 0) return;
  const { data } = await db
    .from("orders")
    .select("id")
    .in("customer_name", names);
  for (const { id } of data ?? []) {
    const { data: files } = await db.storage.from("payment-proofs").list(id);
    if (files?.length) {
      await db.storage
        .from("payment-proofs")
        .remove(files.map((file) => `${id}/${file.name}`));
    }
  }
  await db.from("orders").delete().in("customer_name", names);
}

export type TestAccount = {
  id: string;
  email: string;
  password: string;
  name: string;
};

const testEmail = () =>
  `e2e-${Math.random().toString(36).slice(2, 10)}@example.com`;

/**
 * A dashboard login with a profile, under an "E2E Test" name. Each test makes
 * its own, so the sign-in limit (per account and address) never carries over.
 */
export async function createTestAccount(
  label: string,
  profile: { role: "owner" | "staff"; active?: boolean } | null,
): Promise<TestAccount> {
  const email = testEmail();
  const password = `pw-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const name = testName(label);
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  if (profile) {
    const { error: profileError } = await db.from("profiles").insert({
      id: data.user.id,
      full_name: name,
      role: profile.role,
      active: profile.active ?? true,
    });
    if (profileError) throw profileError;
  }
  return { id: data.user.id, email, password, name };
}

/** An invited login with a staff profile and its set-password link, as 4.4 will send. */
export async function createInvitedStaff(baseUrl: string) {
  const email = testEmail();
  const { data, error } = await db.auth.admin.generateLink({
    type: "invite",
    email,
  });
  if (error) throw error;
  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    full_name: testName("invited"),
    role: "staff",
  });
  if (profileError) throw profileError;
  const link = new URL("/en/admin/set-password", baseUrl);
  link.searchParams.set("token_hash", data.properties.hashed_token);
  link.searchParams.set("type", "invite");
  return { id: data.user.id, email, link: link.toString() };
}

/** Removes test logins and their profiles. Real accounts are never touched. */
export async function deleteTestAccounts(ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await db
    .from("profiles")
    .delete()
    .in("id", ids)
    .like("full_name", "E2E Test %");
  if (error) throw error;
  for (const id of ids) {
    const { data } = await db.auth.admin.getUserById(id);
    if (data.user?.email?.startsWith("e2e-")) {
      await db.auth.admin.deleteUser(id);
    }
  }
}

/** Whether a real, active owner exists, so a test owner can be removed again. */
export async function realOwnerExists() {
  const { data, error } = await db
    .from("profiles")
    .select("id")
    .eq("role", "owner")
    .eq("active", true)
    .not("full_name", "like", "E2E Test %")
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}
