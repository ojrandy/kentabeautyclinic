import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getPublicEnv, getSecretEnv } from "./env";

/**
 * Uses the secret key and skips row level security. Only for the customer order
 * functions and system jobs, never for an admin feature. See docs/SECURITY.md.
 */
export function createSupabaseAdminClient() {
  return createClient<Database>(
    getPublicEnv().NEXT_PUBLIC_SUPABASE_URL,
    getSecretEnv().SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
