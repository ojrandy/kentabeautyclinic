"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Gives Realtime the signed-in session before a channel joins. Without it the
 * channel can join as a visitor, and row level security then sends nothing.
 * supabase-js keeps it current after that, as the session refreshes.
 */
export async function authorise(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.realtime.setAuth(data.session.access_token);
}
